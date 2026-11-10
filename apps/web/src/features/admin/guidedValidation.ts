import type { GuidedOnboardingState, GuidedStep } from "./guidedOnboarding";

export interface GuidedFieldError {
  path: string;
  code: string;
}

export function guidedFieldTarget(
  path: string,
  state: GuidedOnboardingState,
): { step: GuidedStep; id: string } | null {
  if (path === "profile.github_login")
    return { step: "repositories", id: "guided-github-account" };
  const profile =
    /^profile\.(display_name|headline|bio|greeting)(?:\.([a-zA-Z-]+))?$/.exec(
      path,
    );
  if (profile)
    return {
      step: "profile",
      id:
        profile[1] === "display_name"
          ? "guided-profile-display-name"
          : `guided-profile-${profile[1]}-${profile[2] ?? state.locales.default}`,
    };
  const project =
    /^repositories\.(\d+)\.(role|summary|tags)(?:\.([a-zA-Z-]+))?/.exec(path);
  if (project) {
    const repository = state.repositories.filter((value) => value.selected)[
      Number(project[1])
    ];
    if (repository) {
      const slug = repository.metadata.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
      return {
        step: "contributions",
        id:
          project[2] === "tags"
            ? `guided-tags-${slug}`
            : `guided-${project[2]}-${slug}-${project[3] ?? state.locales.default}`,
      };
    }
  }
  return null;
}

export function guidedFieldErrors(value: unknown): GuidedFieldError[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 20)
    .flatMap((field) =>
      field &&
      typeof field === "object" &&
      typeof field.path === "string" &&
      /^[a-zA-Z0-9_.-]{1,180}$/.test(field.path) &&
      typeof field.code === "string" &&
      /^[a-zA-Z0-9_]{1,80}$/.test(field.code)
        ? [{ path: field.path, code: field.code }]
        : [],
    );
}
