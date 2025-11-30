"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CreditCard, Clock, CheckCircle2, XCircle } from "lucide-react";
import { type Bill, payBill } from "@/lib/billing";
import { useAlert } from "@/components/ui/alert";

interface BillCardProps {
  bill: Bill;
  onPaymentInitiated?: () => void;
}

export function BillCard({ bill, onPaymentInitiated }: BillCardProps) {
  const [isPaying, setIsPaying] = React.useState(false);
  const { showAlert } = useAlert();

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const getStatusBadge = () => {
    if (bill.is_overdue) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Overdue
        </Badge>
      );
    }
    if (bill.status === "pending") {
      return (
        <Badge variant="secondary" className="gap-1">
          <Clock className="h-3 w-3" />
          Pending
        </Badge>
      );
    }
    if (bill.status === "paid") {
      return (
        <Badge variant="default" className="gap-1 bg-green-600">
          <CheckCircle2 className="h-3 w-3" />
          Paid
        </Badge>
      );
    }
    if (bill.status === "cancelled") {
      return (
        <Badge variant="secondary" className="gap-1">
          <XCircle className="h-3 w-3" />
          Cancelled
        </Badge>
      );
    }
    return null;
  };

  const getTypeIcon = () => {
    if (bill.type === "renewal_failed") {
      return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
    return <CreditCard className="h-4 w-4 text-muted-foreground" />;
  };

  const handlePayNow = async () => {
    if (!bill.can_pay || bill.is_overdue) {
      showAlert({
        title: "Cannot Pay Bill",
        message: bill.is_overdue
          ? "This bill is overdue. Please contact support."
          : "This bill cannot be paid at this time.",
        type: "error",
      });
      return;
    }

    setIsPaying(true);
    try {
      const response = await payBill(bill.id);
      if (response.checkout_url) {
        // Redirect to payment gateway
        window.location.href = response.checkout_url;
        if (onPaymentInitiated) {
          onPaymentInitiated();
        }
      } else {
        throw new Error("No checkout URL received");
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to initiate payment. Please try again.";
      showAlert({
        title: "Payment Failed",
        message: message,
        type: "error",
      });
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <Card
      className={`${
        bill.is_overdue
          ? "border-destructive/50 bg-destructive/5"
          : bill.status === "pending"
          ? "border-warning/50 bg-warning/5"
          : ""
      }`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 flex-1">
            {getTypeIcon()}
            <div className="flex-1 min-w-0">
              <CardTitle className="text-base sm:text-lg">{bill.plan_name}</CardTitle>
              <CardDescription className="text-xs sm:text-sm mt-1">
                {bill.description}
              </CardDescription>
            </div>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Amount</span>
          <span className="font-semibold text-base">
            {formatCurrency(bill.amount, bill.currency)}
          </span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Due Date</span>
          <span className="font-medium">
            {formatDate(bill.due_date)}
            {bill.days_until_due !== undefined && bill.days_until_due >= 0 && (
              <span className="text-muted-foreground ml-2">
                ({bill.days_until_due} {bill.days_until_due === 1 ? "day" : "days"} remaining)
              </span>
            )}
          </span>
        </div>

        {bill.paid_at && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Paid At</span>
            <span className="font-medium">{formatDate(bill.paid_at)}</span>
          </div>
        )}

        {bill.can_pay && bill.status === "pending" && !bill.is_overdue && (
          <Button
            onClick={handlePayNow}
            disabled={isPaying}
            className="w-full"
            size="sm"
          >
            {isPaying ? (
              <>
                <Clock className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4 mr-2" />
                Pay Now
              </>
            )}
          </Button>
        )}

        {bill.is_overdue && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">This bill is overdue.</p>
                <p className="text-xs mt-1">Please contact support to resolve this issue.</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

