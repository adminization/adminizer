import {describe, expect, it, vi} from "vitest";
import Router from "../src/system/Router";
import MiddlewareManager from "../src/lib/MiddlewareManager";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn(), silly: vi.fn()}}}));

/** The add and edit routes of a model run `config.middlewares` before their own policies, as every other route. */
describe("model routes", () => {
    it("run config.middlewares", async () => {
        const hostMiddleware = vi.fn();
        const routes: Record<string, unknown[]> = {};
        const adminizer: any = {
            config: {routePrefix: "/admin", models: {Dish: {model: "dish"}}, middlewares: [hostMiddleware]},
            app: {all: (path: string, handlers: unknown[]) => { routes[path] = handlers; }},
        };
        adminizer.middlewareManager = new MiddlewareManager(adminizer);

        await new Router(adminizer).bindModelRoutes("Dish");

        expect(Object.keys(routes)).toEqual(["/admin/model/Dish/add", "/admin/model/Dish/edit/:id"]);
        for (const handlers of Object.values(routes)) {
            expect(handlers[0]).toBe(hostMiddleware);
            expect(handlers).toHaveLength(2);
        }
    });
});
