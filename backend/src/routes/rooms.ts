import { Router } from "express";
import type { RoomRepository } from "../repositories/roomRepository";
import { assertSlotInFuture } from "../services/bookingService";
import { roomQuerySchema } from "../validation/rooms";

/** Routes des salles ; à monter derrière le middleware authenticate. */
export function createRoomRouter(
  repository: RoomRepository,
  now: () => Date = () => new Date(),
): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    const { startAt, endAt, ...filters } = roomQuerySchema.parse(request.query);
    const slot = startAt && endAt ? { startAt, endAt } : undefined;
    if (slot) {
      assertSlotInFuture(slot, now());
    }
    const rooms = await repository.list({ ...filters, slot });

    response.status(200).json(rooms);
  });

  return router;
}
