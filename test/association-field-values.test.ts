import {describe, expect, it} from "vitest";
import {setAssociationValues} from "../src/helpers/inertiaAddHelper";

/**
 * The selected options of an association field are found by the identifier of the
 * related record, whatever field names it (`titleField`) and whatever shape the value
 * has: a populated record, a list of them, or plain identifiers of a submitted form.
 */
describe("setAssociationValues", () => {
    const field = (records: Record<string, any>[], titleField?: string) => ({
        config: {type: "association", identifierField: "id", records},
        model: {type: "association", model: "city"},
        modelConfig: titleField ? {titleField} : {},
        populated: undefined,
    }) as any;

    const cities = [{id: 1, name: "Moscow"}, {id: 2, name: "Tver"}];

    it("selects a populated record when the related model names it by titleField", () => {
        const result = setAssociationValues(field(cities, "name"), {id: 2, name: "Tver"} as any);
        expect(result.initValue).toEqual([2]);
        expect(result.initOptions).toEqual([{label: "Moscow", value: 1}, {label: "Tver", value: 2}]);
    });

    it("selects populated records of a collection when the related model has titleField", () => {
        const result = setAssociationValues(field(cities, "name"), [{id: 1, name: "Moscow"}, {id: 2, name: "Tver"}] as any);
        expect(result.initValue).toEqual([1, 2]);
    });

    it("selects plain identifiers of a submitted form whatever their type", () => {
        expect(setAssociationValues(field(cities), ["2"]).initValue).toEqual([2]);
        expect(setAssociationValues(field(cities), "1" as any).initValue).toEqual([1]);
    });

    it("selects nothing for an empty value", () => {
        expect(setAssociationValues(field(cities, "name"), null as any).initValue).toEqual([]);
        expect(setAssociationValues(field(cities), undefined as any).initValue).toEqual([]);
    });
});
