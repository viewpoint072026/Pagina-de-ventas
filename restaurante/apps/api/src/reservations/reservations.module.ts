import { Module } from "@nestjs/common";
import { AdminReservationsController, MyReservationsController, ReservationsController } from "./reservations.controller";
import { ReservationsService } from "./reservations.service";

@Module({ controllers: [ReservationsController, MyReservationsController, AdminReservationsController], providers: [ReservationsService], exports: [ReservationsService] })
export class ReservationsModule {}
