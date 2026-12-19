import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AdminOnly, CurrentUser, OptionalAuth, Public, type AuthUser } from "../auth/decorators";
import { EventDto, EventListDto, LangQueryDto, PrivateEventDto, PrivateEventListDto, PrivateEventUpdateDto, RegisterDto, RegistrationUpdateDto, TokenQueryDto } from "./dto";
import { EventsService } from "./events.service";
import { PrivateEventsService } from "./private-events.service";

const uuid = new ParseUUIDPipe({ version: "4" });
const CODE = /^EV-[A-Z0-9]{6}$/;

/** Eventos públicos: calendario, ficha, inscripción y eventos privados. */
@Controller()
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly privateEvents: PrivateEventsService,
  ) {}

  @Public() @Get("events")
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=120")
  list(@Query() q: LangQueryDto) {
    return this.events.list(q.lang ?? "es");
  }

  @Public() @Get("events/:slug")
  @Header("Cache-Control", "public, max-age=15, stale-while-revalidate=60")
  bySlug(@Param("slug") slug: string, @Query() q: LangQueryDto) {
    return this.events.bySlug(slug.slice(0, 80), q.lang ?? "es");
  }

  @OptionalAuth() @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("events/:slug/registrations")
  register(@Param("slug") slug: string, @Body() dto: RegisterDto, @CurrentUser() user?: AuthUser) {
    return this.events.register(slug.slice(0, 80), dto, user?.id);
  }

  @Public() @Get("event-registrations/:code")
  @Header("Cache-Control", "no-store")
  registration(@Param("code") code: string, @Query() q: TokenQueryDto) {
    return this.events.registration(this.code(code), q.token, q.lang ?? "es", q.tx);
  }

  @Public() @Post("event-registrations/:code/cancel")
  @HttpCode(200)
  cancel(@Param("code") code: string, @Query() q: TokenQueryDto) {
    return this.events.cancelByGuest(this.code(code), q.token, q.lang ?? "es");
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("private-events")
  privateEvent(@Body() dto: PrivateEventDto) {
    return this.privateEvents.create(dto);
  }

  private code(raw: string) {
    const c = raw.toUpperCase();
    return CODE.test(c) ? c : "EV-INVALID";
  }
}

/** Panel: eventos, inscripciones y solicitudes de eventos privados. */
@AdminOnly()
@Controller("admin")
export class AdminEventsController {
  constructor(
    private readonly events: EventsService,
    private readonly privateEvents: PrivateEventsService,
  ) {}

  @Get("events")
  list(@Query() q: EventListDto) {
    return this.events.adminList(q);
  }

  @Post("events")
  create(@Body() dto: EventDto) {
    return this.events.create(dto);
  }

  @Get("events/:id")
  get(@Param("id", uuid) id: string) {
    return this.events.adminGet(id);
  }

  @Put("events/:id")
  update(@Param("id", uuid) id: string, @Body() dto: EventDto) {
    return this.events.update(id, dto);
  }

  @Delete("events/:id")
  @HttpCode(204)
  remove(@Param("id", uuid) id: string) {
    return this.events.remove(id);
  }


  @Patch("event-registrations/:id")
  updateRegistration(@Param("id", uuid) id: string, @Body() dto: RegistrationUpdateDto) {
    return this.events.updateRegistration(id, dto);
  }

  @Get("private-events")
  privateList(@Query() q: PrivateEventListDto) {
    return this.privateEvents.list(q);
  }

  @Patch("private-events/:id")
  privateUpdate(@Param("id", uuid) id: string, @Body() dto: PrivateEventUpdateDto) {
    return this.privateEvents.update(id, dto);
  }
}
