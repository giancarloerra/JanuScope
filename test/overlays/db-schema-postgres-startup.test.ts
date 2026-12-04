import pg from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import { postgresDriver } from "../../src/overlays/db-schema/drivers/postgres.js";

const uri = "postgresql://fixture@synthetic.invalid/example";

describe("PostgreSQL schema startup parameters", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock("pg");
  });

  it.each([
    ["database", `${uri}%00name`],
    ["fallback application name", `${uri}?fallback_application_name=report%00name`],
    ["session options", `${uri}?options=fixture%00value`],
  ])("rejects a NUL in the %s before connecting", async (_field, connectionString) => {
    const connect = vi
      .spyOn(pg.Client.prototype, "connect")
      .mockRejectedValue(new Error("socket stop"));

    await expect(postgresDriver.introspect(connectionString, {})).rejects.toThrow(
      "postgres: startup parameters must not contain NUL bytes",
    );
    expect(connect).not.toHaveBeenCalled();
  });

  it("preserves valid encoded text and the connection error", async () => {
    const connectionError = new Error("socket stop");
    const connect = vi.spyOn(pg.Client.prototype, "connect").mockRejectedValue(connectionError);

    await expect(
      postgresDriver.introspect(`${uri}?application_name=report%20%2500`, {}),
    ).rejects.toBe(connectionError);
    expect(connect).toHaveBeenCalledOnce();
  });

  it.each([true, false])(
    "checks the client when pg has no native module export (native=%s)",
    async (native) => {
      const connect = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
      const Client = class {
        native = native ? { connect: vi.fn() } : undefined;
        connect = connect;
        query = vi.fn().mockResolvedValue({ rows: [] });
        end = vi.fn().mockResolvedValue(undefined);
      };
      vi.doMock("pg", () => ({
        default: { Client },
      }));

      const snapshot = postgresDriver.introspect(uri, {});
      if (native) {
        await expect(snapshot).resolves.toEqual({ dialect: "postgres", tables: [] });
        expect(connect).toHaveBeenCalledOnce();
      } else {
        await expect(snapshot).rejects.toThrow("cannot validate startup parameters");
        expect(connect).not.toHaveBeenCalled();
      }
    },
  );
});
