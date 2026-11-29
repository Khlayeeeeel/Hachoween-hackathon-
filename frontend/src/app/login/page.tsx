import React from "react";
import { LoginInterface } from "@/components/auth/LoginInterface";

export const metadata = {
  title: "Authenticate — MIRAGE Workstation",
  description: "Security login gate for the MIRAGE Financial Intelligence Workstation.",
};

export default function LoginPage() {
  return <LoginInterface redirectTo="/desktop" />;
}
