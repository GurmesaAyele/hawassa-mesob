import { useEffect, useState } from "react";
import VipPwaApp from "../pages/VipPwaApp";
import { clearAllVipSelectionState } from "../utils/vipScheduleMessages";

/**
 * Portal VIP Ticket modal wrapper.
 * Renders the exact same 3-tab mobile-first & desktop-consistent VIP experience
 * (Book VIP, My Passes, Live Queue) used at /vip.
 */
const VIPTicket = () => {
  const [isOpen, setIsOpen] = useState(() => {
    try {
      return sessionStorage.getItem("vip_flow_is_open") === "true";
    } catch {
      return false;
    }
  });
  const [initialService, setInitialService] = useState(null);

  useEffect(() => {
    try {
      sessionStorage.setItem("vip_flow_is_open", isOpen ? "true" : "false");
    } catch {
      // ignore storage errors
    }
  }, [isOpen]);

  useEffect(() => {
    const handleOpenVip = (event) => {
      if (event.detail?.service) {
        setInitialService(event.detail.service);
      }
      setIsOpen(true);
    };
    window.addEventListener("openVipTicket", handleOpenVip);
    return () => window.removeEventListener("openVipTicket", handleOpenVip);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    setInitialService(null);
    clearAllVipSelectionState();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <VipPwaApp embedded onClose={handleClose} initialService={initialService} />
    </div>
  );
};

export default VIPTicket;
