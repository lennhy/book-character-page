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

    // the Kit form's button reads "Get Chapter 1"; change it here (the real fix is in Kit's form settings)
    const OLD = /get chapter 1/i;
    const NEW = "Read Chapter 1";
    const relabel = () => {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (OLD.test(node.nodeValue)) node.nodeValue = node.nodeValue.replace(OLD, NEW);
      }
      container.querySelectorAll("input[type=submit], input[type=button]").forEach((el) => {
        if (OLD.test(el.value)) el.value = el.value.replace(OLD, NEW);
      });
    };
    const observer = new MutationObserver(relabel);
    observer.observe(container, { childList: true, subtree: true, characterData: true });
    relabel();

    // remove the script when leaving the page so it isn't added twice on return
    return () => {
      observer.disconnect();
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
