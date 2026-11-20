import { expect, it } from "vitest";
import { LANGUAGES } from "../../i18n/languages";
import { localPreviewLabel } from "./localPreview";
import { simplifiedLocalPreview } from "./__fixtures__/localPreview";

it("marks local previews as unpublished in every supported language", () => {
  expect(LANGUAGES.map((language) => localPreviewLabel(language.tag))).toEqual([
    "本機預覽・尚未上線",
    simplifiedLocalPreview,
    "Local preview · not published",
    "Vista previa local · sin publicar",
  ]);
});
