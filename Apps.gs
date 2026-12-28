// دالة إرسال الطلب للواتساب
function sendOrderToWhatsApp(event) {
    event.preventDefault();

    // تأكد من مطابقة أسماء الـ IDs مع الـ HTML عندك
    const name = document.getElementById('name').value;
    const phone = document.getElementById('phone').value;
    const address = document.getElementById('address').value;
    const product = document.getElementById('product').value;

    // الرقم بالصيغة الدولية بدون زايد أو فراغات
    const whatsappNumber = '213780390092';

    // تجهيز—
