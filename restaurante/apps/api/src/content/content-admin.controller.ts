import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { AdminOnly } from "../auth/decorators";
import { AdminReviewQueryDto, AdminReviewUpdateDto, GalleryDto, MessageQueryDto, MessageUpdateDto, ReorderDto, TeamDto } from "./dto";
import { ContentService } from "./content.service";

const uuid = new ParseUUIDPipe({ version: "4" });

/** Panel: reseñas, galería, equipo, mensajes de contacto y suscriptores del boletín (tarea 7). */
@AdminOnly()
@Controller("admin")
export class ContentAdminController {
  constructor(private readonly content: ContentService) {}

  // ------------------------------------------------------------ reseñas

  @Get("reviews")
  reviews(@Query() q: AdminReviewQueryDto) {
    return this.content.adminReviews(q);
  }

  @Patch("reviews/:id")
  updateReview(@Param("id", uuid) id: string, @Body() dto: AdminReviewUpdateDto) {
    return this.content.updateReview(id, dto);
  }

  @Delete("reviews/:id")
  @HttpCode(204)
  deleteReview(@Param("id", uuid) id: string) {
    return this.content.deleteReview(id);
  }

  // ------------------------------------------------------------ galería

  @Get("gallery")
  gallery() {
    return this.content.adminGallery();
  }

  @Post("gallery")
  createImage(@Body() dto: GalleryDto) {
    return this.content.createImage(dto);
  }

  @Put("gallery/order")
  reorderGallery(@Body() dto: ReorderDto) {
    return this.content.reorderGallery(dto);
  }

  @Patch("gallery/:id")
  updateImage(@Param("id", uuid) id: string, @Body() dto: GalleryDto) {
    return this.content.updateImage(id, dto);
  }

  @Delete("gallery/:id")
  @HttpCode(204)
  deleteImage(@Param("id", uuid) id: string) {
    return this.content.deleteImage(id);
  }

  // ------------------------------------------------------------ equipo

  @Get("team")
  team() {
    return this.content.adminTeam();
  }

  @Post("team")
  createTeam(@Body() dto: TeamDto) {
    return this.content.createTeam(dto);
  }

  @Put("team/order")
  reorderTeam(@Body() dto: ReorderDto) {
    return this.content.reorderTeam(dto);
  }

  @Patch("team/:id")
  updateTeam(@Param("id", uuid) id: string, @Body() dto: TeamDto) {
    return this.content.updateTeam(id, dto);
  }

  @Delete("team/:id")
  @HttpCode(204)
  deleteTeam(@Param("id", uuid) id: string) {
    return this.content.deleteTeam(id);
  }

  // ------------------------------------------------------------ mensajes y boletín

  @Get("messages")
  messages(@Query() q: MessageQueryDto) {
    return this.content.messages(q);
  }

  @Patch("messages/:id")
  updateMessage(@Param("id", uuid) id: string, @Body() dto: MessageUpdateDto) {
    return this.content.updateMessage(id, dto.handled);
  }

  @Delete("messages/:id")
  @HttpCode(204)
  deleteMessage(@Param("id", uuid) id: string) {
    return this.content.deleteMessage(id);
  }

  @Get("newsletter")
  subscribers() {
    return this.content.subscribers();
  }

  @Get("newsletter.csv")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="suscriptores.csv"')
  subscribersCsv() {
    return this.content.subscribersCsv();
  }

  @Delete("newsletter/:id")
  @HttpCode(204)
  deleteSubscriber(@Param("id", uuid) id: string) {
    return this.content.deleteSubscriber(id);
  }
}
