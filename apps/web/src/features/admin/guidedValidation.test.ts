import { expect, it } from "vitest";
import { AdminRequestError } from "./AdminPage";
import { guidedFieldErrors, guidedFieldTarget } from "./guidedValidation";
import { initialGuidedOnboardingState } from "./guidedOnboarding";

it("retains 422 field information and locates the GitHub account in step 2", () => {
  const error = new AdminRequestError(
    "CONFIG_INVALID",
    422,
    undefined,
    undefined,
    [
      {
        path: "profile.github_login",
        code: "value_error",
        message: "untrusted text",
      },
    ],
  );
  expect(error.fields).toEqual([
    { path: "profile.github_login", code: "value_error" },
  ]);
  expect(
    guidedFieldTarget(error.fields[0].path, initialGuidedOnboardingState()),
  ).toEqual({ step: "repositories", id: "guided-github-account" });
  expect(
    guidedFieldTarget("profile.bio.en", initialGuidedOnboardingState()),
  ).toEqual({ step: "profile", id: "guided-profile-bio-en" });
  expect(
    guidedFieldErrors([
      { path: "<script>", code: "bad" },
      { path: "profile.bio", code: "<script>" },
    ]),
  ).toEqual([]);
});
