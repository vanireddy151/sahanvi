"use client";

import { useEffect } from "react";
import { noteCameFrom } from "../lib/cameFrom";

export default function CameFrom() {
  useEffect(noteCameFrom, []);
  return null;
}
