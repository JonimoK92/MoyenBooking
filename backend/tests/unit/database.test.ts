import { getTestDatabaseUrl } from "../../src/config/database";

describe("PostgreSQL test database configuration", () => {
  it("TU01 accepts a distinct test database whose name ends in _test", () => {
    const environment = {
      DATABASE_URL: "postgresql://user:password@localhost:5432/moyenbooking",
      DATABASE_TEST_URL: "postgresql://user:password@localhost:5432/moyenbooking_test",
    };

    expect(getTestDatabaseUrl(environment)).toBe(environment.DATABASE_TEST_URL);
  });

  it("TU02 rejects a test URL that points to the development database", () => {
    const environment = {
      DATABASE_URL: "postgresql://user:password@localhost:5432/moyenbooking",
      DATABASE_TEST_URL: "postgresql://user:password@localhost:5432/moyenbooking",
    };

    expect(() => getTestDatabaseUrl(environment)).toThrow(
      "DATABASE_TEST_URL must point to a different database than DATABASE_URL.",
    );
  });

  it("TU03 rejects a test database without the _test suffix", () => {
    const environment = {
      DATABASE_URL: "postgresql://user:password@localhost:5432/moyenbooking",
      DATABASE_TEST_URL: "postgresql://user:password@localhost:5432/moyenbooking-testing",
    };

    expect(() => getTestDatabaseUrl(environment)).toThrow(
      'The database name in DATABASE_TEST_URL must end in "_test".',
    );
  });

  it("TU04 rejects a test URL that uses a non-PostgreSQL protocol", () => {
    const environment = {
      DATABASE_URL: "postgresql://user:password@localhost:5432/moyenbooking",
      DATABASE_TEST_URL: "mongodb://localhost:27017/moyenbooking_test",
    };

    expect(() => getTestDatabaseUrl(environment)).toThrow(
      "DATABASE_TEST_URL must use the postgres or postgresql protocol.",
    );
  });
});
