import { useRef, useEffect } from "react";
import "./mailchimp-form.scss";
import PageShell from "../PageShell/PageShell";

// Kit (ConvertKit) newsletter form, loaded as an embedded script
export default function MailchimpForm() {
  const formRef = useRef(null);

  useEffect(() => {
    const container = formRef.current;
    const script = document.createElement("script");

    script.async = true;
    script.src = "https://polyverge.kit.com/94599f7ce9/index.js";
    script.setAttribute("data-uid", "94599f7ce9");

    container.appendChild(script);
    // remove the script when leaving the page so it isn't added twice on return
    return () => {
      container.innerHTML = "";
    };
  }, []);

  return (
    <PageShell title="newsletter">
      <div className="newsletter-container">
        <div ref={formRef}></div>
      </div>
    </PageShell>
  );
}
