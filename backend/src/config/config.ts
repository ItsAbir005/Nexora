import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
const frontendUrls = [...new Set([
    frontendUrl,
    ...(process.env.FRONTEND_URLS || '').split(',')
        .map((url) => url.trim().replace(/\/+$/, ''))
        .filter(Boolean),
])];

const config = {
    env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 3000,
    jwt: {
        secret: process.env.JWT_SECRET || 'fallback-secret-for-dev-only',
        expiresIn: '1d',
    },
    db: {
        url: process.env.DATABASE_URL,
        systemUrl: process.env.SYSTEM_DATABASE_URL,
    },
    rls: {
        enforced: process.env.RLS_ENFORCED === 'true',
    },
    email: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD?.replace(/\s/g, ''),
        resendApiKey: process.env.RESEND_API_KEY,
        from: process.env.EMAIL_FROM || 'onboarding@resend.dev',
    },
    frontendUrl,
    frontendUrls,
    stripe: {
        secretKey: process.env.STRIPE_SECRET_KEY || process.env.STRIPES_SECRET_KEY || '',
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || process.env.STRIPES_PUBLISHABLE_KEY || '',
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    },
};

// Simple validation to ensure essential variables are present in production
if (config.env === 'production') {
    const essential = ['DATABASE_URL', 'JWT_SECRET', 'EMAIL_USER', 'EMAIL_PASSWORD'];
    essential.forEach((key) => {
        if (!process.env[key]) {
            console.warn(`CRITICAL: Environment variable ${key} is missing in production!`);
        }
    });
}

export default config;
