export interface RazorpayCheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (result: RazorpayCheckoutResult) => void;
  modal: {
    ondismiss: () => void;
  };
  theme: {
    color: string;
  };
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let checkoutScriptPromise: Promise<void> | null = null;

function loadCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a web browser.'));
  }
  if (window.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;

  checkoutScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve();
      } else {
        checkoutScriptPromise = null;
        reject(new Error('Razorpay Checkout could not be initialized.'));
      }
    };
    script.onerror = () => {
      checkoutScriptPromise = null;
      reject(new Error('Unable to load Razorpay Checkout.'));
    };
    document.body.appendChild(script);
  });

  return checkoutScriptPromise;
}

export async function openRazorpayCheckout(
  options: Omit<RazorpayOptions, 'handler' | 'modal' | 'theme'>
): Promise<RazorpayCheckoutResult> {
  await loadCheckoutScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) {
    throw new Error('Razorpay Checkout is unavailable.');
  }

  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      ...options,
      theme: { color: '#1d4d40' },
      handler: resolve,
      modal: {
        ondismiss: () =>
          reject(new Error('Checkout was closed before payment completed.')),
      },
    });
    checkout.open();
  });
}
