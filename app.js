(function () {
  "use strict";

  // ====== الإعدادات ======
  const CART_KEY = "chic-cart";
  // رابط الـ Web app من Google Apps Script (استبدل XXXX بالرابط الفعلي)
  const ORDER_API = "https://script.google.com/macros/s/XXXX/exec";
  // رقم واتساب المتجر لاستقبال الاستفسارات (بالصيغة الدولية بدون +، مثال: 213550123456)
  const WHATSAPP_NUMBER = "213790039092";

  // ====== مساعدات ======
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let cart = loadCart();
  let category = "all";

  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      // تجاهل المنتجات المحذوفة من الكتالوج
      return saved.filter((item) => PRODUCTS.some((p) => p.id === item.id && item.qty > 0));
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 3000);
  }

  // ====== الكتالوج والبحث ======
  function productCard(p) {
    return `
      <article class="card">
        <div class="img-wrap">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" data-info="${p.id}" title="اضغط لطلب المعلومات عبر واتساب">
        </div>
        <div class="card-body">
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.description)}</p>
          <div class="card-foot">
            <span class="price">${p.price} دج</span>
            <button class="btn" data-add="${p.id}">أضف للسلة</button>
          </div>
        </div>
      </article>`;
  }

  function renderProducts() {
    const q = $("#search").value.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      const inCat = category === "all" || p.category === category;
      const matches =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return inCat && matches;
    });
    $("#grid").innerHTML = list.length
      ? list.map(productCard).join("")
      : '<p class="empty">لا توجد منتجات مطابقة لبحثك.</p>';
  }

  // ====== السلة ======
  function addToCart(id) {
    const item = cart.find((i) => i.id === id);
    if (item) item.qty += 1;
    else cart.push({ id, qty: 1 });
    saveCart();
    toast("تمت الإضافة إلى السلة ✓");
  }

  function changeQty(id, delta) {
    const item = cart.find((i) => i.id === id);
    if (!item) return;
    item.qty += delta;
    cart = cart.filter((i) => i.qty > 0);
    saveCart();
  }

  function removeItem(id) {
    cart = cart.filter((i) => i.id !== id);
    saveCart();
  }

  function cartTotal() {
    return cart.reduce((sum, i) => {
      const p = PRODUCTS.find((x) => x.id === i.id);
      return sum + (p ? p.price * i.qty : 0);
    }, 0);
  }

  function renderCart() {
    const count = cart.reduce((n, i) => n + i.qty, 0);
    $("#cartCount").textContent = count;

    $("#cartItems").innerHTML = cart
      .map((i) => {
        const p = PRODUCTS.find((x) => x.id === i.id);
        return `
          <li class="cart-item">
            <img src="${esc(p.image)}" alt="${esc(p.name)}">
            <div>
              <div class="name">${esc(p.name)}</div>
              <div class="unit">${p.price} دج</div>
              <div class="qty">
                <button data-delta="-1" data-id="${p.id}" aria-label="تقليل">−</button>
                <span>${i.qty}</span>
                <button data-delta="1" data-id="${p.id}" aria-label="زيادة">+</button>
              </div>
            </div>
            <button class="remove" data-remove="${p.id}">حذف</button>
          </li>`;
      })
      .join("");

    $("#cartEmpty").style.display = cart.length ? "none" : "block";
    $("#cartTotal").textContent = `${cartTotal()} دج`;
    $("#checkoutBtn").disabled = cart.length === 0;
  }

  function openCart(open) {
    $("#cart").classList.toggle("open", open);
    $("#overlay").classList.toggle("show", open);
  }

  // ====== نموذج الطلب ======
  const PHONE_RE = /^(05|06|07)\d{8}$/; // أرقام جزائرية: 10 أرقام تبدأ بـ 05 أو 06 أو 07

  function validateOrder(data) {
    const errors = {};
    if (!data.firstName.trim()) errors.firstName = "أدخل الاسم";
    if (!data.lastName.trim()) errors.lastName = "أدخل اللقب";
    if (!PHONE_RE.test(data.phone)) errors.phone = "رقم الهاتف غير صحيح (مثال: 0550123456)";
    if (!WILAYAS.includes(data.wilaya)) errors.wilaya = "اختر الولاية";
    if (data.address.trim().length < 5) errors.address = "أدخل العنوان الكامل";
    return errors;
  }

  async function submitOrder(e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    data.phone = data.phone.replace(/\s|-/g, "");

    // التحقق من البيانات قبل الإرسال
    const errors = validateOrder(data);
    form.querySelectorAll("input, select, textarea").forEach((el) => {
      el.classList.toggle("invalid", Boolean(errors[el.name]));
    });
    $("#formError").textContent = Object.values(errors)[0] || "";
    if (Object.keys(errors).length) return;

    if (cart.length === 0) {
      $("#formError").textContent = "السلة فارغة.";
      return;
    }

    // تعطيل الزر أثناء الإرسال
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = "جارٍ الإرسال...";

    try {
      const res = await fetch(ORDER_API, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          phone: data.phone,
          wilaya: data.wilaya,
          address: data.address.trim(),
          // نرسل المعرّف والكمية فقط، والخادم يحسب الأسعار
          items: cart.map((i) => ({ id: i.id, qty: i.qty }))
        })
      });
      const result = await res.json();

      if (!result.ok) {
        $("#formError").textContent = result.errors
          ? result.errors.join("، ")
          : "حدث خطأ، حاول مجدداً.";
        return;
      }

      // نجاح: تفريغ السلة وإغلاق النموذج
      cart = [];
      saveCart();
      form.reset();
      $("#checkoutDialog").close();
      openCart(false);
      toast(`تم تأكيد طلبك ✓ رقم الطلب: ${result.orderId}`);
    } catch (err) {
      $("#formError").textContent = "تعذّر الاتصال بالخادم، حاول مجدداً.";
    } finally {
      btn.disabled = false;
      btn.textContent = "تأكيد الطلب";
    }
  }

  // ====== استفسار عبر واتساب ======
  function openWhatsAppInquiry(name, price) {
    const message = `مرحباً، أريد معلومات عن المنتج:\n${name}\nالسعر: ${price}`;
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener");
  }

  // ====== الأحداث ======
  function init() {
    // تعبئة قائمة الولايات
    const select = $("#wilayaSelect");
    WILAYAS.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w;
      opt.textContent = w;
      select.appendChild(opt);
    });

    renderProducts();
    renderCart();

    $("#search").addEventListener("input", renderProducts);

    $("#filters").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      category = btn.dataset.cat;
      document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderProducts();
    });

    document.addEventListener("click", (e) => {
      // الضغط على صورة المنتج: نقرأ الاسم والسعر من البطاقة نفسها في الصفحة
      const img = e.target.closest(".img-wrap img");
      if (img) {
        const card = img.closest(".card");
        const name = card.querySelector("h3").textContent.trim();
        const price = card.querySelector(".price").textContent.trim();
        return openWhatsAppInquiry(name, price);
      }

      const add = e.target.closest("[data-add]");
      if (add) return addToCart(Number(add.dataset.add));

      const delta = e.target.closest("[data-delta]");
      if (delta) return changeQty(Number(delta.dataset.id), Number(delta.dataset.delta));

      const rm = e.target.closest("[data-remove]");
      if (rm) return removeItem(Number(rm.dataset.remove));
    });

    $("#cartToggle").addEventListener("click", () => openCart(true));
    $("#cartClose").addEventListener("click", () => openCart(false));
    $("#overlay").addEventListener("click", () => openCart(false));

    $("#checkoutBtn").addEventListener("click", () => {
      openCart(false);
      $("#formError").textContent = "";
      $("#checkoutDialog").showModal();
    });
    $("#checkoutClose").addEventListener("click", () => $("#checkoutDialog").close());
    $("#checkoutForm").addEventListener("submit", submitOrder);
  }

  init();
})();
