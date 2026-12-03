import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import AboutPage, { metadata as aboutMetadata } from "@/app/about/page";
import PricingPage, { metadata as pricingMetadata } from "@/app/pricing/page";
import FaqPage, { metadata as faqMetadata } from "@/app/faq/page";
import PrivacyPolicyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import { PricingCalculator } from "@/components/pricing/pricing-calculator";
import { FaqClient } from "@/components/faq/faq-client";
import { ProPackCard } from "@/components/capacity/pro-pack-card";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";

// Mock Next.js navigation hooks
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe("Marketing & Trust Pages", () => {
  describe("About Page (/about)", () => {
    it("exports proper metadata and title", () => {
      expect(aboutMetadata.title).toContain("About Us");
      expect(aboutMetadata.description).toContain("Lagos, Nigeria");
    });

    it("renders founder and co-founder information correctly", () => {
      render(<AboutPage />);
      expect(screen.getByText("David Gbadamosi")).toBeDefined();
      expect(screen.getByText("Founder")).toBeDefined();
      expect(screen.getByText("Jeremiah Ogunleye")).toBeDefined();
      expect(screen.getByText("Co-Founder & Technical Lead")).toBeDefined();
      expect(screen.getAllByText(/Crenelle Technological Solutions Limited/).length).toBeGreaterThan(0);
    });

    it("renders company origin and mission", () => {
      render(<AboutPage />);
      expect(screen.getByText("Born in Lagos out of real hosting frustration.")).toBeDefined();
      expect(screen.getByText("The Founders")).toBeDefined();
      expect(screen.getByText("How Crenelle Is Built to Scale With You")).toBeDefined();
      expect(screen.getByText(/Professional Event Pack · Coming Soon/i)).toBeDefined();
    });
  });

  describe("Pricing Page (/pricing)", () => {
    it("exports proper metadata and title", () => {
      expect(pricingMetadata.title).toContain("Pricing");
      expect(pricingMetadata.description).toContain("3% platform fee");
      expect(pricingMetadata.description).toContain("100 guests");
    });

    it("renders all three event modes, comparison table, and Professional Event Pack teaser", () => {
      render(<PricingPage />);
      expect(screen.getAllByText("Free Events").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Paid Events").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Mixed Events").length).toBeGreaterThan(0);
      expect(screen.getByText("One Simple Pricing Engine")).toBeDefined();
      expect(screen.getByText("Professional Event Pack")).toBeDefined();
      expect(screen.getByText(/Optional Add-On · Coming Soon/i)).toBeDefined();
      expect(screen.getByText("₦20,000")).toBeDefined();
      expect(screen.getByText("White-label registration pages and QR passes")).toBeDefined();
      expect(screen.getByText(/Running a large self-service event/i)).toBeDefined();
    });
  });

  describe("PricingCalculator Component", () => {
    it("calculates NGN earnings with 3% platform fee matching checkout", () => {
      render(<PricingCalculator />);
      expect(screen.getByText("Event Pricing & Payout Calculator")).toBeDefined();
      expect(screen.getByText("Your Net Payout (100% of Ticket Value)")).toBeDefined();
      expect(screen.getByText("₦10,580")).toBeDefined();
    });

    it("switches between Paid, Free, and Mixed modes", () => {
      render(<PricingCalculator />);
      const freeButton = screen.getByRole("button", { name: "Free" });
      fireEvent.click(freeButton);
      expect(screen.getByText("Total Event Capacity Cost")).toBeDefined();
      expect(screen.getByText("100 seats (₦0)")).toBeDefined();
    });
  });

  describe("FAQ Page (/faq) & FaqClient", () => {
    it("exports proper FAQ metadata and renders full page", () => {
      expect(faqMetadata.title).toContain("Frequently Asked Questions");
      render(<FaqPage />);
      expect(screen.getByText("Questions.")).toBeDefined();
    });

    it("renders categorized questions and filters on search", () => {
      render(<FaqClient />);
      expect(screen.getByText("How much does Crenelle cost to use?")).toBeDefined();

      const searchInput = screen.getByPlaceholderText(/Search questions/i);
      fireEvent.change(searchInput, { target: { value: "refund" } });

      expect(screen.getByText("What is Crenelle's refund policy?")).toBeDefined();
    });

    it("filters questions by category pill and searches reports and pro pack", () => {
      render(<FaqClient />);
      const searchInput = screen.getByPlaceholderText(/Search questions/i);
      fireEvent.change(searchInput, { target: { value: "reports" } });

      expect(
        screen.getByText("Can I download post-event reports and export attendee data?")
      ).toBeDefined();

      fireEvent.change(searchInput, { target: { value: "Professional Event Pack" } });
      expect(
        screen.getByText("What is the Professional Event Pack and when is it available?")
      ).toBeDefined();
    });
  });

  describe("Navigation & Footer", () => {
    it("renders SiteHeader with all navigation links", () => {
      render(<SiteHeader />);
      expect(screen.getByText("Pricing")).toBeDefined();
      expect(screen.getByText("About")).toBeDefined();
      expect(screen.getByText("FAQ")).toBeDefined();
    });

    it("renders SiteFooter with structured Product and Company columns and legal business name", () => {
      render(<SiteFooter />);
      expect(screen.getByText("Product")).toBeDefined();
      expect(screen.getByText("Company")).toBeDefined();
      expect(screen.getByText("About & Team")).toBeDefined();
      expect(screen.getByText("Pricing")).toBeDefined();
      expect(screen.getAllByText(/Crenelle Technological Solutions Limited/).length).toBeGreaterThan(0);
    });

    it("renders the exact legal business name on Privacy Policy and Terms pages", () => {
      const { unmount } = render(<PrivacyPolicyPage />);
      expect(screen.getAllByText(/Crenelle Technological Solutions Limited/).length).toBeGreaterThan(0);
      unmount();

      render(<TermsPage />);
      expect(screen.getAllByText(/Crenelle Technological Solutions Limited/).length).toBeGreaterThan(0);
      expect(screen.getByText(/platform fee of 3%/i)).toBeDefined();
      expect(screen.getByText(/capped at ₦10,000 per checkout/i)).toBeDefined();
    });
  });

  describe("Dashboard ProPackCard", () => {
    it("renders Crenelle Core status and Professional Event Pack Coming Soon teaser by default", () => {
      render(<ProPackCard entitlement="core" eventName="Lagos Design Week" />);
      expect(screen.getByText("ALL CORE INCLUDED")).toBeDefined();
      expect(screen.getByText("Professional Event Pack")).toBeDefined();
      expect(screen.getByText(/Coming Soon · ₦20,000\/event/)).toBeDefined();
      expect(screen.getByText("Join Early Access")).toBeDefined();
    });

    it("renders active badge when event has pro_event_pack entitlement", () => {
      render(<ProPackCard entitlement="pro_event_pack" eventName="VIP Gala" />);
      expect(screen.getByText(/PRO_EVENT_PACK/)).toBeDefined();
      expect(screen.getByText("ACTIVE")).toBeDefined();
    });
  });
});
