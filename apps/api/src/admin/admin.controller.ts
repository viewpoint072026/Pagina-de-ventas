import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors, BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { AdminOnly, CurrentUser, type AuthUser } from "../auth/decorators";
import { StorageService } from "../storage/storage.service";
import { AdminService } from "./admin.service";
import {
  CouponDto, HandledDto, HiddenDto, ListQueryDto, OrderStatusDto, ProductInputDto, StatsQueryDto, StockDto, TaxonomyDto, UserUpdateDto,
} from "./dto";

const TAXONOMY = { categorias: "category", marcas: "brand", colecciones: "collection" } as const;
type TaxonomyPath = keyof typeof TAXONOMY;
const kindOf = (path: string) => {
  const k = TAXONOMY[path as TaxonomyPath];
  if (!k) throw new BadRequestException();
  return k;
};

/** Panel de administración: todas las rutas exigen rol ADMIN. */
@AdminOnly()
@Controller("admin")
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly storage: StorageService,
  ) {}

  @Get("stats")
  stats(@Query() q: StatsQueryDto) {
    return this.admin.stats(q.days);
  }

  @Get("products")
  products(@Query() q: ListQueryDto) {
    return this.admin.products(q);
  }

  @Get("products/:id")
  product(@Param("id", ParseUUIDPipe) id: string) {
    return this.admin.product(id);
  }

  @Post("products")
  createProduct(@Body() dto: ProductInputDto) {
    return this.admin.createProduct(dto);
  }

  @Put("products/:id")
  updateProduct(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ProductInputDto) {
    return this.admin.updateProduct(id, dto);
  }

  @Delete("products/:id")
  deleteProduct(@Param("id", ParseUUIDPipe) id: string) {
    return this.admin.deleteProduct(id);
  }

  @Post("uploads")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException("Adjunta una imagen en el campo 'file'");
    return this.storage.saveImage(file);
  }

  @Get("taxonomy/:kind")
  taxonomy(@Param("kind") kind: string) {
    return this.admin.taxonomy(kindOf(kind));
  }

  @Post("taxonomy/:kind")
  createTaxonomy(@Param("kind") kind: string, @Body() dto: TaxonomyDto) {
    return this.admin.createTaxonomy(kindOf(kind), dto);
  }

  @Put("taxonomy/:kind/:id")
  updateTaxonomy(@Param("kind") kind: string, @Param("id", ParseUUIDPipe) id: string, @Body() dto: TaxonomyDto) {
    return this.admin.updateTaxonomy(kindOf(kind), id, dto);
  }

  @HttpCode(204) @Delete("taxonomy/:kind/:id")
  deleteTaxonomy(@Param("kind") kind: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.admin.deleteTaxonomy(kindOf(kind), id);
  }

  @Get("inventory")
  inventory(@Query() q: ListQueryDto) {
    return this.admin.inventory(q);
  }

  @Patch("inventory/:variantId")
  setStock(@Param("variantId", ParseUUIDPipe) id: string, @Body() dto: StockDto) {
    return this.admin.setStock(id, dto);
  }

  @Get("orders")
  orders(@Query() q: ListQueryDto) {
    return this.admin.orderList(q);
  }

  @Get("orders/:id")
  order(@Param("id", ParseUUIDPipe) id: string) {
    return this.admin.order(id);
  }

  @Patch("orders/:id/status")
  orderStatus(@Param("id", ParseUUIDPipe) id: string, @Body() dto: OrderStatusDto, @CurrentUser() user: AuthUser) {
    return this.admin.orderStatus(id, dto, user.id);
  }

  @Get("users")
  users(@Query() q: ListQueryDto) {
    return this.admin.users(q);
  }

  @Patch("users/:id")
  updateUser(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UserUpdateDto, @CurrentUser() user: AuthUser) {
    return this.admin.updateUser(id, dto, user.id);
  }

  @Get("coupons")
  coupons() {
    return this.admin.coupons();
  }

  @Post("coupons")
  createCoupon(@Body() dto: CouponDto) {
    return this.admin.createCoupon(dto);
  }

  @Put("coupons/:id")
  updateCoupon(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CouponDto) {
    return this.admin.updateCoupon(id, dto);
  }

  @HttpCode(204) @Delete("coupons/:id")
  deleteCoupon(@Param("id", ParseUUIDPipe) id: string) {
    return this.admin.deleteCoupon(id);
  }

  @Get("reviews")
  reviews(@Query() q: ListQueryDto) {
    return this.admin.reviews(q);
  }

  @Patch("reviews/:id")
  hideReview(@Param("id", ParseUUIDPipe) id: string, @Body() dto: HiddenDto) {
    return this.admin.hideReview(id, dto.hidden);
  }

  @Get("messages")
  messages(@Query() q: ListQueryDto) {
    return this.admin.messages(q);
  }

  @Patch("messages/:id")
  markMessage(@Param("id", ParseUUIDPipe) id: string, @Body() dto: HandledDto) {
    return this.admin.markMessage(id, dto.handled);
  }
}
