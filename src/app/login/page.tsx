"use client"

import { useEffect, useRef } from 'react';
import { getRedirectResult } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/use-toast';
import LoginForm from '@/components/auth/LoginForm';
import { loginDestination } from '@/lib/login-return';

export default function LoginPage() {
  const { socialLogin } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const redirectResult = useRef<ReturnType<typeof getRedirectResult> | null>(null);

  const getRedirectErrorMessage = (error: any) => {
    if (error.code === "auth/unauthorized-domain") {
      return "Domain deploy chưa được thêm trong Firebase Authentication > Settings > Authorized domains.";
    }
    if (error.code === "auth/operation-not-allowed") {
      return "Google sign-in chưa được bật trong Firebase Authentication > Sign-in method.";
    }
    return error.message || "Failed to complete social login";
  };

  useEffect(() => {
    let active = true;
    redirectResult.current ??= getRedirectResult(auth);
    const handleRedirectResult = async () => {
      try {
        const result = await redirectResult.current;
        if (!active) return;
        
        if (result && result.user) {
          // User came back from social login redirect
          const token = await result.user.getIdToken();
          
          // Determine provider from providerId
          const providerId = result.providerId || result.user.providerData[0]?.providerId;
          let provider: 'google' | 'facebook' = 'google';
          
          if (providerId?.includes('facebook')) {
            provider = 'facebook';
          }

          const response = await socialLogin(provider, token, {
            email: result.user.email,
            name: result.user.displayName,
            avatar: result.user.photoURL,
            providerId: result.user.uid,
          });

          const target = loginDestination(response.user.role);
          if (response.user.role === "admin") {
            window.location.assign(target);
          } else {
            router.replace(target);
          }
        }
      } catch (error: any) {
        if (!active) return;
        console.error("Redirect result error:", error);
        
        // Only show error if it's not a cancelled operation
        if (error.code !== 'auth/popup-closed-by-user' && 
            error.code !== 'auth/cancelled-popup-request') {
          toast({
            title: "Authentication Failed",
            description: getRedirectErrorMessage(error),
            variant: "destructive",
          });
        }
      }
    };

    handleRedirectResult();
    return () => { active = false; };
  }, [socialLogin, router, toast]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/20 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-grid-pattern opacity-5" />
      <div className="absolute top-0 left-0 w-96 h-96 bg-primary/20 rounded-full blur-3xl -translate-x-32 -translate-y-32" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl translate-x-32 translate-y-32" />
      
      <div className="relative z-10">
        <LoginForm />
      </div>
    </div>
  );
} 
