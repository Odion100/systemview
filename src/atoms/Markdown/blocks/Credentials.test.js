import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Credentials from "./Credentials";
import ServiceContext from "../../../ServiceContext";
import { MarkdownScopeProvider } from "../context";
import loadService from "../../../utils/loadService";

// The block reaches the project's Credentials service through loadService — mock it so the test
// controls set/has/forget and can watch exactly what crosses the wire.
jest.mock("../../../utils/loadService");

const setSpy = jest.fn();
const hasSpy = jest.fn();
const forgetSpy = jest.fn();

beforeEach(() => {
  setSpy.mockResolvedValue({ domain: "github_com", has: { username: true, password: true } });
  hasSpy.mockResolvedValue({ domain: "github_com", username: false, password: false });
  forgetSpy.mockResolvedValue({ domain: "github_com", forgot: true });
  loadService.mockReturnValue({ Credentials: { set: setSpy, has: hasSpy, forget: forgetSpy } });
});

const SERVICES = [
  { projectCode: "autobot", system: { connectionData: {} }, headers: {}, credentials: {} },
];

const mount = (ui, { scope = {}, services = SERVICES } = {}) =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <ServiceContext.Provider value={{ connectedServices: services }}>
        <MarkdownScopeProvider value={scope}>{ui}</MarkdownScopeProvider>
      </ServiceContext.Provider>
    </MemoryRouter>
  );

describe("::credentials", () => {
  it("draws the domain from the label and the collection controls", () => {
    mount(<Credentials label="github.com" attrs={{ project: "autobot" }} />);
    expect(screen.getByText("credentials")).toBeInTheDocument();
    expect(screen.getByText("github.com")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("username")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("password")).toBeInTheDocument();
  });

  it("saves through the service — and the secret NEVER enters the document", async () => {
    mount(<Credentials label="github.com" attrs={{ project: "autobot" }} />);
    // the block takes no document-write callback and uses none — there is nowhere for a secret to
    // land in the markdown. Prove the value goes to the SERVICE and is then cleared from the field.
    fireEvent.change(screen.getByPlaceholderText("username"), { target: { value: "me" } });
    const pw = screen.getByPlaceholderText("password");
    fireEvent.change(pw, { target: { value: "s3cret" } });
    fireEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() =>
      expect(setSpy).toHaveBeenCalledWith({ domain: "github.com", username: "me", password: "s3cret" })
    );
    // the password field is cleared the moment it is saved — it lingers nowhere
    await waitFor(() => expect(pw.value).toBe(""));
    // and the secret is not written as text anywhere in the rendered block
    expect(screen.queryByText("s3cret")).toBeNull();
    expect(await screen.findByText("saved")).toBeInTheDocument();
  });

  it("shows only MASKED status from has() — which fields are held, never a value", async () => {
    hasSpy.mockResolvedValue({ domain: "github_com", username: true, password: true });
    mount(<Credentials label="github.com" attrs={{ project: "autobot" }} />);
    expect(await screen.findByText(/stored · username · password/)).toBeInTheDocument();
    // a forget control appears once something is held
    expect(screen.getByRole("button", { name: "forget" })).toBeInTheDocument();
  });

  it("forgets through the service", async () => {
    hasSpy.mockResolvedValue({ domain: "github_com", username: true, password: false });
    mount(<Credentials label="github.com" attrs={{ project: "autobot" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "forget" }));
    await waitFor(() => expect(forgetSpy).toHaveBeenCalledWith({ domain: "github.com" }));
    expect(await screen.findByText("forgotten")).toBeInTheDocument();
  });

  it("disables itself and says so when the project's service is not connected", () => {
    mount(<Credentials label="github.com" attrs={{ project: "autobot" }} />, { services: [] });
    expect(screen.getByText("no autobot service connected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "save" })).toBeDisabled();
  });

  it("offers a domain field when the directive names no domain", () => {
    mount(<Credentials attrs={{ project: "autobot" }} />);
    expect(screen.getByPlaceholderText("domain (e.g. github.com)")).toBeInTheDocument();
  });
});
