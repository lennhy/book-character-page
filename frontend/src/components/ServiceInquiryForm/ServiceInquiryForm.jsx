import React, { useState } from "react";
import "./service-inquiry-form.scss";
import PageShell from "../PageShell/PageShell";

/*
  contactform.jsx
  ------------------------------------------------------------
  contact form that sends submissions straight to your inbox
  through web3forms. no email app needed on the visitor's side.

  the access key is read from an environment variable:
  - locally: put REACT_APP_WEB3FORMS_KEY=your-key in a .env file
  - on aws amplify: add REACT_APP_WEB3FORMS_KEY in environment variables
*/

// swap this file in frontend/public/screens to change the picture
const PICTURE = { backgroundImage: `url(${process.env.PUBLIC_URL}/screens/statue.jpg)` };

const ACCESS_KEY = process.env.REACT_APP_WEB3FORMS_KEY;

const projectTypes = [
  "commercial / brand video",
  "ai vfx",
  "other",
];

const emptyForm = {
  name: "",
  email: "",
  projectType: "",
  budget: "",
  message: "",
};

export default function ServiceInquiryForm() {
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState("idle"); // idle | sending | success | error
  const [error, setError] = useState("");

  const update = (field) => (e) =>
    setForm({ ...form, [field]: e.target.value });

  const validate = () => {
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError("please fill in your name, email and message.");
      return false;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      setError("please enter a valid email address.");
      return false;
    }
    setError("");
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    // honeypot: real people never see or tick this box, bots often do
    const botcheck = e.target.elements.botcheck.checked;
    if (botcheck) return;

    if (!ACCESS_KEY) {
      setStatus("error");
      setError("form is not set up yet (missing access key).");
      return;
    }

    setStatus("sending");

    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: `project inquiry: ${form.projectType || "general"} from ${form.name}`,
          from_name: "polyverge website",
          name: form.name,
          email: form.email,
          project_type: form.projectType || "not specified",
          budget: form.budget || "not specified",
          message: form.message,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus("success");
        setForm(emptyForm);
      } else {
        setStatus("error");
        setError(data.message || "something went wrong. please try again.");
      }
    } catch {
      setStatus("error");
      setError("couldn't send right now. please check your connection and try again.");
    }
  };

  if (status === "success") {
    return (
      <PageShell title="contact" className="postcard-page">
        <div className="postcard postcard--sent">
          <div className="postcard__image" style={PICTURE} aria-hidden="true" />
          <div className="postcard__right">
            <p className="postcard__brand">polyverge</p>
            <h1 className="postcard__title">message <span className="postcard__mark">sent</span></h1>
            <p className="postcard__lede">thanks for reaching out. i'll get back to you soon.</p>
            <button className="postcard__send" onClick={() => setStatus("idle")}>
              send another
            </button>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="contact" className="postcard-page">
      <form className="postcard" onSubmit={handleSubmit} noValidate>
        <div className="postcard__image" style={PICTURE} aria-hidden="true" />

        <div className="postcard__right">
          <p className="postcard__brand">polyverge</p>
          <h1 className="postcard__title">let's work <span className="postcard__mark">together</span></h1>
          <p className="postcard__lede">
            tell me about your project and i'll get back to you.
            <br />
            commercial &amp; brand video, ai vfx and more.
          </p>

          {/* hidden spam trap, keep display: none */}
          <input
            type="checkbox"
            name="botcheck"
            style={{ display: "none" }}
            tabIndex={-1}
            autoComplete="off"
          />

          <label>
            name *
            <input type="text" value={form.name} onChange={update("name")} placeholder="your name" />
          </label>

          <label>
            email *
            <input type="email" value={form.email} onChange={update("email")} placeholder="you@example.com" />
          </label>

          <div className="postcard__row">
            <label>
              project type
              <select value={form.projectType} onChange={update("projectType")}>
                <option value="">select one</option>
                {projectTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              budget
              <input type="text" value={form.budget} onChange={update("budget")} placeholder="budget range" />
            </label>
          </div>

          <label>
            message *
            <textarea
              value={form.message}
              onChange={update("message")}
              placeholder="what are you looking to create? include dates, locations or links."
            />
          </label>

          {error && <p className="postcard__error">{error}</p>}

          <div className="postcard__foot">
            <button type="submit" className="postcard__send" disabled={status === "sending"}>
              {status === "sending" ? "sending..." : "send message"}
            </button>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
