import { NextRequest, NextResponse } from "next/server";

// The session JWT is stored in an HttpOnly cookie. When it is present, the
// visitor is already authenticated, so the landing page should be skipped.
const SESSION_COOKIE = "token";

// Redirect authenticated visitors straight to the dashboard before the landing
// page is rendered. This keeps them from being asked to sign in again.
export const proxy = (request: NextRequest) => {
    if (request.cookies.has(SESSION_COOKIE)) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
};

// Only the landing page is guarded. Public pages such as the privacy policy
// remain accessible to everyone.
export const config = {
    matcher: ["/"]
};
