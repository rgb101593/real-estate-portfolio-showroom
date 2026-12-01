// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App.js";
import { summarize, latestDay } from "./data/explorer.js";
afterEach(cleanup);
describe("portfolio dashboard", () => {
  it("starts with the daily operating view and has a separate weekly view", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "daily" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("region", { name: "daily portfolio metrics" }),
    ).toHaveTextContent("Physical occupancy");
    fireEvent.click(screen.getByRole("button", { name: "weekly" }));
    expect(
      screen.getByRole("heading", { name: "Weekly overview" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "weekly" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  it("opens a property comparison from ordinary dashboard controls", () => {
    render(<App />);
    expect(
      screen.queryByText("What happened at Harbor Point?"),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Property"), {
      target: { value: "harbor" },
    });
    fireEvent.change(screen.getByLabelText("Compare with"), {
      target: { value: "all" },
    });
    expect(screen.getByLabelText("Property")).toHaveValue("harbor");
    expect(screen.getByLabelText("Compare with")).toHaveValue("all");
    expect(screen.getByText("4 fewer occupied units.")).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: /Gross resident A\/R/ }),
    );
    expect(
      screen.getByRole("img", { name: "Gross resident A/R trend" }),
    ).toBeVisible();
  });
  it("recalculates only after the portfolio selection is applied", () => {
    render(<App />);
    fireEvent.click(screen.getByText("Choose portfolio properties"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Harbor Point" }));
    expect(
      screen.getByText(/862 units · Viewing 5 of 5 properties/),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Apply selection" }));
    expect(
      screen.getByText(/690 units · Viewing 4 of 5 properties/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Harbor Point" }),
    ).not.toBeInTheDocument();
    const before = summarize(latestDay),
      excluded = summarize(latestDay, "all", 1, [
        "northstar",
        "riverbend",
        "parkline",
        "summit",
      ]);
    const harbor = summarize(latestDay, "harbor");
    expect(excluded.occupied).toBe(before.occupied - harbor.occupied);
    expect(excluded.physical).toBe(excluded.occupied / 690);
  });
});
