import { randomUUID } from "node:crypto";
import { HttpError } from "../../src/errors";
import type { Booking, BookingRepository } from "../../src/repositories/bookingRepository";
import { createBookingService } from "../../src/services/bookingService";

const NOW = new Date("2030-01-01T00:00:00.000Z");
const userId = randomUUID();
const roomId = randomUUID();
const futureSlot = {
  startAt: new Date("2030-01-02T10:00:00.000Z"),
  endAt: new Date("2030-01-02T11:00:00.000Z"),
};

function createRepository(overrides: Partial<BookingRepository> = {}) {
  return {
    checkAvailability: jest.fn().mockResolvedValue({ roomExists: true, available: true }),
    create: jest.fn(),
    ...overrides,
  } satisfies BookingRepository;
}

function createService(repository: BookingRepository) {
  return createBookingService(repository, () => NOW);
}

async function expectHttpError(promise: Promise<unknown>, status: number, code: string) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(HttpError);
  expect(error).toMatchObject({ status, code });
}

describe("Booking service", () => {
  it("TU36 books the room for the given user and returns the stored booking", async () => {
    const booking: Booking = {
      id: randomUUID(),
      userId,
      roomId,
      roomName: "Salle Turing",
      ...futureSlot,
      createdAt: NOW,
    };
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "created", booking }),
    });

    await expect(createService(repository).bookRoom(userId, roomId, futureSlot)).resolves.toBe(
      booking,
    );
    expect(repository.create).toHaveBeenCalledWith(userId, roomId, futureSlot);
  });

  it("TU37 rejects a slot that starts now without reaching the repository", async () => {
    const repository = createRepository();
    const slot = { startAt: NOW, endAt: new Date(NOW.getTime() + 60 * 60 * 1000) };

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, slot),
      400,
      "SLOT_IN_PAST",
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("TU38 turns a taken slot into a 409 SLOT_UNAVAILABLE error", async () => {
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "slot_taken" }),
    });

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, futureSlot),
      409,
      "SLOT_UNAVAILABLE",
    );
  });

  it("TU39 turns an unknown room into a 404 ROOM_NOT_FOUND error", async () => {
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "room_not_found" }),
    });

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, futureSlot),
      404,
      "ROOM_NOT_FOUND",
    );
  });

  it("TU40 reports an occupied slot as unavailable", async () => {
    const repository = createRepository({
      checkAvailability: jest.fn().mockResolvedValue({ roomExists: true, available: false }),
    });

    await expect(createService(repository).checkAvailability(roomId, futureSlot)).resolves.toBe(
      false,
    );
  });

  it("TU41 reports an unknown room as 404 when checking availability", async () => {
    const repository = createRepository({
      checkAvailability: jest.fn().mockResolvedValue({ roomExists: false, available: false }),
    });

    await expectHttpError(
      createService(repository).checkAvailability(roomId, futureSlot),
      404,
      "ROOM_NOT_FOUND",
    );
  });
});
