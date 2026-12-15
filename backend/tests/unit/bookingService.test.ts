import { randomUUID } from "node:crypto";
import { HttpError } from "../../src/errors";
import type { Booking, BookingRepository } from "../../src/repositories/bookingRepository";
import { createBookingService, getBookingStatus } from "../../src/services/bookingService";

const NOW = new Date("2030-01-01T00:00:00.000Z");
const HOUR = 60 * 60 * 1000;
const userId = randomUUID();
const roomId = randomUUID();
const futureSlot = {
  startAt: new Date("2030-01-02T10:00:00.000Z"),
  endAt: new Date("2030-01-02T11:00:00.000Z"),
};

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: randomUUID(),
    userId,
    roomId,
    roomName: "Salle Turing",
    ...futureSlot,
    createdAt: NOW,
    cancelledAt: null,
    ...overrides,
  };
}

function createRepository(overrides: Partial<BookingRepository> = {}) {
  return {
    checkAvailability: jest.fn().mockResolvedValue({ roomExists: true, available: true }),
    create: jest.fn(),
    listByUser: jest.fn().mockResolvedValue([]),
    cancel: jest.fn(),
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

describe("Service de réservation : réserver une salle", () => {
  it("TU36 réserve la salle pour l'utilisateur donné et renvoie la réservation enregistrée", async () => {
    const booking = makeBooking();
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "created", booking }),
    });

    await expect(createService(repository).bookRoom(userId, roomId, futureSlot)).resolves.toEqual({
      ...booking,
      status: "upcoming",
    });
    expect(repository.create).toHaveBeenCalledWith(userId, roomId, futureSlot);
  });

  it("TU37 refuse un créneau qui commence maintenant sans appeler le repository", async () => {
    const repository = createRepository();
    const slot = { startAt: NOW, endAt: new Date(NOW.getTime() + HOUR) };

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, slot),
      400,
      "SLOT_IN_PAST",
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("TU38 transforme un créneau pris en erreur 409 SLOT_UNAVAILABLE", async () => {
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "slot_taken" }),
    });

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, futureSlot),
      409,
      "SLOT_UNAVAILABLE",
    );
  });

  it("TU39 transforme une salle inconnue en erreur 404 ROOM_NOT_FOUND", async () => {
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "room_not_found" }),
    });

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, futureSlot),
      404,
      "ROOM_NOT_FOUND",
    );
  });

  it("TU53 transforme un interblocage persistant en erreur 503 BOOKING_RETRY_NEEDED", async () => {
    const repository = createRepository({
      create: jest.fn().mockResolvedValue({ status: "deadlock" }),
    });

    await expectHttpError(
      createService(repository).bookRoom(userId, roomId, futureSlot),
      503,
      "BOOKING_RETRY_NEEDED",
    );
  });

  it("TU40 indique qu'un créneau occupé n'est pas disponible", async () => {
    const repository = createRepository({
      checkAvailability: jest.fn().mockResolvedValue({ roomExists: true, available: false }),
    });

    await expect(createService(repository).checkAvailability(roomId, futureSlot)).resolves.toBe(
      false,
    );
  });

  it("TU41 renvoie 404 pour une salle inconnue lors de la vérification de disponibilité", async () => {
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

describe("Statut d'une réservation", () => {
  it("TU44 marque une réservation annulée comme cancelled, même si elle est dans le futur", () => {
    expect(getBookingStatus(makeBooking({ cancelledAt: NOW }), NOW)).toBe("cancelled");
  });

  it("TU45 marque comme past une réservation qui finit maintenant (créneau semi-ouvert)", () => {
    const booking = makeBooking({ startAt: new Date(NOW.getTime() - HOUR), endAt: NOW });

    expect(getBookingStatus(booking, NOW)).toBe("past");
  });

  it("TU46 marque comme ongoing une réservation qui commence maintenant", () => {
    const booking = makeBooking({ startAt: NOW, endAt: new Date(NOW.getTime() + HOUR) });

    expect(getBookingStatus(booking, NOW)).toBe("ongoing");
  });

  it("TU47 marque comme upcoming une réservation qui commence plus tard", () => {
    expect(getBookingStatus(makeBooking(), NOW)).toBe("upcoming");
  });
});

describe("Service de réservation : lister et annuler", () => {
  it("TU48 liste uniquement les réservations de l'appelant et ajoute leur statut", async () => {
    const pastBooking = makeBooking({
      startAt: new Date(NOW.getTime() - 2 * HOUR),
      endAt: new Date(NOW.getTime() - HOUR),
    });
    const repository = createRepository({
      listByUser: jest.fn().mockResolvedValue([makeBooking(), pastBooking]),
    });

    const bookings = await createService(repository).listUserBookings(userId);

    expect(repository.listByUser).toHaveBeenCalledWith(userId);
    expect(bookings.map((booking) => booking.status)).toEqual(["upcoming", "past"]);
  });

  it("TU49 annule avec l'identifiant de l'appelant et l'horloge du service", async () => {
    const booking = makeBooking({ cancelledAt: NOW });
    const repository = createRepository({
      cancel: jest.fn().mockResolvedValue({ status: "cancelled", booking }),
    });

    const result = await createService(repository).cancelBooking(userId, booking.id);

    expect(repository.cancel).toHaveBeenCalledWith(userId, booking.id, NOW);
    expect(result.status).toBe("cancelled");
  });

  it("TU50 transforme une réservation inexistante ou d'un autre en erreur 404 BOOKING_NOT_FOUND", async () => {
    const repository = createRepository({
      cancel: jest.fn().mockResolvedValue({ status: "not_found" }),
    });

    await expectHttpError(
      createService(repository).cancelBooking(userId, randomUUID()),
      404,
      "BOOKING_NOT_FOUND",
    );
  });

  it("TU51 refuse une double annulation avec 409 BOOKING_ALREADY_CANCELLED", async () => {
    const repository = createRepository({
      cancel: jest.fn().mockResolvedValue({ status: "already_cancelled" }),
    });

    await expectHttpError(
      createService(repository).cancelBooking(userId, randomUUID()),
      409,
      "BOOKING_ALREADY_CANCELLED",
    );
  });

  it("TU52 refuse d'annuler une réservation commencée avec 409 BOOKING_ALREADY_STARTED", async () => {
    const repository = createRepository({
      cancel: jest.fn().mockResolvedValue({ status: "already_started" }),
    });

    await expectHttpError(
      createService(repository).cancelBooking(userId, randomUUID()),
      409,
      "BOOKING_ALREADY_STARTED",
    );
  });
});
