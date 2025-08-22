// src/components/QRCodeDisplay.tsx
import React from "react";
import QRCode from "react-qr-code";

interface QRCodeDisplayProps {
  url: string;
  size?: number; // react-qr-code auto-scales, so optional
}

const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({ url }) => {
  return <QRCode value={url} />;
};

export default QRCodeDisplay;
