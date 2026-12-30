import { z } from "zod";

export const minTenths = 5;
export const maxTenths = 50;
export const ratingSchema = z
  .number()
  .min(minTenths / 10)
  .max(maxTenths / 10)
  .multipleOf(0.1);
