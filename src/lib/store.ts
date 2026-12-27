/** True in the Amazon Appstore build of the Android app (VITE_STORE=amazon at build time). */
export const AMAZON = import.meta.env.VITE_STORE === 'amazon';
