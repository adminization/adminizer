import {describe, expect, it} from "vitest";
import {inertiaGroupHelper} from "../src/helpers/inertiaGroupHelper";
import {AccessRightsHelper, modelDepartment} from "../src/helpers/accessRightsHelper";
import ru from "../src/translations/ru.json";

/**
 * The group form shows the rights in the language of the user: their names, their
 * descriptions and their sections; the section of a model is named by its title.
 */
describe("rights in the group form", () => {
    const dictionary: Record<string, string> = {...ru, Dishes: "Блюда", "Stock Manager": "Управление остатками", Stock: "Остатки"};
    const translate = (key: string) => dictionary[key] ?? key;

    it("are translated, a model section by its title", () => {
        const helper = new AccessRightsHelper({} as any);
        helper.registerModelTokens("Dish");
        const groupedTokens = {
            [modelDepartment("Dish")]: helper.getTokensByDepartment(modelDepartment("Dish")),
            Stock: [{id: "stock", name: "Stock Manager", description: "Stock Manager", department: "Stock"}],
        };
        const req = {
            i18n: {__: translate},
            adminizer: {config: {routePrefix: "/admin", models: {Dish: {model: "dish", title: "Dishes"}}}},
        } as any;

        const props = inertiaGroupHelper({name: "Group", uri: "/admin/model/Group"} as any, req, [], groupedTokens as any);

        expect(props.groupedTokens.map((section) => section.header)).toEqual(["Модель: Блюда", "Остатки"]);
        expect(props.groupedTokens[0].fields.map((field) => field.label)).toEqual(["Создание записей", "Просмотр записей", "Изменение записей", "Удаление записей"]);
        expect(props.groupedTokens[0].fields[1].tooltip).toBe("Видеть записи модели");
        expect(props.groupedTokens[1].fields[0].label).toBe("Управление остатками");
    });
});
