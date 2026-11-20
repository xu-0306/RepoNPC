declare module "opencc-js/core" {
  export function ConverterFactory(
    ...groups: string[][]
  ): (text: string) => string;
}

declare module "opencc-js/from/twp" {
  const dictionaries: string[];
  export default dictionaries;
}

declare module "opencc-js/to/cn" {
  const dictionaries: string[];
  export default dictionaries;
}
