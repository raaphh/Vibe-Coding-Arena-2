export const linkedInDomains = ["POSITIONS", "EDUCATION", "SKILLS"] as const;

export type LinkedInDomain = (typeof linkedInDomains)[number];

export type LinkedInEntry = {
  id: string;
  domain: LinkedInDomain;
  text: string;
};
