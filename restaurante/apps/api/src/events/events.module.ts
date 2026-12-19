import { Module } from "@nestjs/common";
import { AdminEventsController, EventsController } from "./events.controller";
import { EventsService } from "./events.service";
import { PrivateEventsService } from "./private-events.service";

@Module({ controllers: [EventsController, AdminEventsController], providers: [EventsService, PrivateEventsService], exports: [EventsService] })
export class EventsModule {}
