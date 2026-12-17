
import { useState } from "react";
import { api, setTokens, clearTokens } from "../api/client";

export default function AuthPanel({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (mode === "register") {
        await api("/auth/register/", {
          method: "POST",
          body: JSON.stringify(form),
        });
      }

      const tokens = await api("/auth/login/", {
        method: "POST",
        body: JSON.stringify({
          username: form.username,
          password: form.password,
        }),
      });

      setTokens(tokens);

      // Retrieve the authenticated user's role.
      const user = await api("/auth/me/");

      onAuthenticated(user);
    } catch (err) {
      clearTokens();
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-10 max-w-md rounded-2xl bg-white p-7 shadow"
    >
      <h2 className="text-2xl font-bold">
        {mode === "login" ? "Welcome back" : "Create account"}
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        Sign in to explore and book events.
      </p>

      <label className="mt-5 block text-sm font-medium">
        Username
      </label>

      <input
        className="mt-1 w-full rounded-lg border p-3"
        required
        value={form.username}
        onChange={(e) =>
          setForm({ ...form, username: e.target.value })
        }
      />

      {mode === "register" && (
        <>
          <label className="mt-4 block text-sm font-medium">
            Email
          </label>

          <input
            type="email"
            className="mt-1 w-full rounded-lg border p-3"
            required
            value={form.email}
            onChange={(e) =>
              setForm({ ...form, email: e.target.value })
            }
          />
        </>
      )}

      <label className="mt-4 block text-sm font-medium">
        Password
      </label>

      <input
        type="password"
        className="mt-1 w-full rounded-lg border p-3"
        required
        minLength={8}
        value={form.password}
        onChange={(e) =>
          setForm({ ...form, password: e.target.value })
        }
      />

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        disabled={busy}
        className="mt-5 w-full rounded-lg bg-indigo-600 p-3 font-semibold text-white disabled:opacity-50"
      >
        {busy
          ? "Please wait..."
          : mode === "login"
            ? "Login"
            : "Register"}
      </button>

      <button
        type="button"
        className="mt-4 w-full text-sm text-indigo-700"
        onClick={() => {
          setMode(mode === "login" ? "register" : "login");
          setError("");
        }}
      >
        {mode === "login"
          ? "Need an account? Register"
          : "Already registered? Login"}
      </button>
    </form>
  );
}
