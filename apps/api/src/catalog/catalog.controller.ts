import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser, Public, type AuthUser } from "../auth/decorators";
import { CatalogService } from "./catalog.service";
import { PageDto, ProductQueryDto, ReviewDto, SuggestQueryDto } from "./dto";

@Controller("catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public() @Get("home")
  home() {
    return this.catalog.home();
  }

  @Public() @Get("products")
  list(@Query() q: ProductQueryDto) {
    return this.catalog.list(q);
  }

  @Public() @Get("facets")
  facets(@Query() q: ProductQueryDto) {
    return this.catalog.facets(q);
  }

  @Public() @Get("suggest")
  suggest(@Query() q: SuggestQueryDto) {
    return this.catalog.suggest(q.q);
  }

  @Public() @Get("products/:slug")
  detail(@Param("slug") slug: string) {
    return this.catalog.detail(slug);
  }

  @Public() @Get("products/:slug/reviews")
  reviews(@Param("slug") slug: string, @Query() q: PageDto) {
    return this.catalog.reviews(slug, q.pagina);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("products/:slug/reviews")
  addReview(@CurrentUser() user: AuthUser, @Param("slug") slug: string, @Body() dto: ReviewDto) {
    return this.catalog.addReview(user.id, slug, dto);
  }

  @Public() @Get("categories")
  categories() {
    return this.catalog.categories();
  }

  @Public() @Get("collections")
  collections() {
    return this.catalog.collections();
  }

  @Public() @Get("collections/:slug")
  collection(@Param("slug") slug: string) {
    return this.catalog.collection(slug);
  }

  @Public() @Get("brands")
  brands() {
    return this.catalog.brands();
  }
}
