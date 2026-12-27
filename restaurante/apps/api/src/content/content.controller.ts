import { Body, Controller, Get, Header, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser, OptionalAuth, Public, type AuthUser } from "../auth/decorators";
import { OriginGuard } from "../auth/guards";
import { ContactDto, LangQueryDto, NewsletterDto, ReviewCreateDto, ReviewListQueryDto } from "./dto";
import { ContentService } from "./content.service";

const CACHE = "public, max-age=30, stale-while-revalidate=300";

/** Contenido público del sitio: inicio, nosotros, galería, reseñas, contacto y boletín. */
@Public()
@Controller("content")
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Get("home")
  @Header("Cache-Control", CACHE)
  home(@Query() q: LangQueryDto) {
    return this.content.home(q.lang ?? "es");
  }

  @Get("team")
  @Header("Cache-Control", CACHE)
  team(@Query() q: LangQueryDto) {
    return this.content.team(q.lang ?? "es");
  }

  @Get("gallery")
  @Header("Cache-Control", CACHE)
  gallery(@Query() q: LangQueryDto) {
    return this.content.gallery(q.lang ?? "es");
  }

  @Get("reviews")
  @Header("Cache-Control", CACHE)
  reviews(@Query() q: ReviewListQueryDto) {
    return this.content.reviews(q);
  }

  @Post("reviews")
  @OptionalAuth() @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  createReview(@Body() dto: ReviewCreateDto, @CurrentUser() user?: AuthUser) {
    return this.content.createReview(dto, user?.id);
  }

  @Post("contact")
  @HttpCode(201) @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  contact(@Body() dto: ContactDto) {
    return this.content.contact(dto);
  }

  @Post("newsletter")
  @HttpCode(201) @UseGuards(OriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  subscribe(@Body() dto: NewsletterDto) {
    return this.content.subscribe(dto);
  }
}
