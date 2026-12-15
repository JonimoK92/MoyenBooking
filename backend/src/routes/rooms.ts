import { Router } from "express";
import type { RoomRepository } from "../repositories/roomRepository";
import { roomQuerySchema } from "../validation/rooms";

/** Routes des salles ; à monter derrière le middleware authenticate. */
export function createRoomRouter(repository: RoomRepository): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    const filters = roomQuerySchema.parse(request.query);
    const rooms = await repository.list(filters);

    response.status(200).json(rooms);
  });

  return router;
}
