import {describe, expect, it, vi} from "vitest";
import {RequestProcessor} from "../src/lib/requestProcessor";
import inlineUpdate from "../src/controllers/inlineUpdate";
import {DataAccessor} from "../src/lib/DataAccessor";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn()}}}));

/** A cleared input of a number the model allows to be null saves null, not the old value. */
describe("a cleared nullable number", () => {
    const fields = {
        cookingTimeMax: {config: {type: "number"}, model: {type: "number", allowNull: true}},
        weight: {config: {type: "number"}, model: {type: "number"}},
    } as any;

    it("stays empty in the processed form, for the controller to save null", () => {
        const data = RequestProcessor.processRequest({params: {}, query: {}, body: {cookingTimeMax: "", weight: "5"}} as any, fields);
        expect(data).toEqual({cookingTimeMax: "", weight: 5});
    });

    it("is not a number where the model does not allow null", () => {
        const data = RequestProcessor.processRequest({params: {}, query: {}, body: {weight: ""}} as any, fields);
        expect(Number.isNaN(data.weight)).toBe(true);
    });

    it("is saved as null by an inline edit, and refused where null is not allowed", async () => {
        const update = vi.fn(async () => [{id: 1}]);
        vi.spyOn(DataAccessor.prototype, "getFieldsConfig").mockReturnValue(fields);
        const send = async (field: string) => {
            const res = {status: vi.fn().mockReturnThis(), json: vi.fn()} as any;
            await inlineUpdate({
                params: {modelResourceName: "Dish", id: "1"},
                body: {field, value: ""},
                originalUrl: "/admin/model/Dish/inline/1",
                adminizer: {
                    config: {routePrefix: "/admin", identifierField: "id", models: {Dish: {model: "dish"}}},
                    modelHandler: {getResource: () => ({primaryKey: "id", update})},
                },
            } as any, res);
            return res;
        };

        await send("cookingTimeMax");
        expect(update).toHaveBeenCalledWith({id: "1"}, {cookingTimeMax: null}, expect.anything());

        const refused = await send("weight");
        expect(refused.status).toHaveBeenCalledWith(400);
        expect(update).toHaveBeenCalledTimes(1);
    });
});
