const ORDER_API = "https://script.google.com/macros/s/XXXX/exec";

const orderForm = document.getElementById("orderForm");
const submitBtn = orderForm ? orderForm.querySelector('button[type="submit"]') : null;
const statusMsg = document.getElementById("statusMessage");

function setStatus(message, isError = false) {
  if (!statusMsg) return;
  statusMsg.textContent = message;
  statusMsg.style.color = isError ? "#d93025" : "#188038";
}

if (orderForm) {
  orderForm.addEventListener("submit", async (event) =&gt; {
    event.preventDefault();

    const formData = new FormData(orderForm);
    const payload = Object.fromEntries(formData.entries());

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.dataset.originalText = submitBtn.textContent;
      submitBtn.textContent = "جاري الإرسال...";
    }
    setStatus("جاري إرسال الطلب...");

    try {
      const response = await fetch(ORDER_API, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const result = await response.json().catch(() =&gt; ({ ok: true }));

      if (result.ok === false) {
        throw new Error(result.error || "تعذّر حفظ الطلب");
      }

      setStatus("تم إرسال طلبك بنجاح!");
      orderForm.reset();
    } catch (error) {
      console.error("Order submission failed:", error);
      setStatus("حدث خطأ أثناء إرسال الطلب. تأكد من الاتصال وحاول مجدداً.", true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = submitBtn.dataset.originalText || "إرسال الطلب";
      }
    }
  });
}
