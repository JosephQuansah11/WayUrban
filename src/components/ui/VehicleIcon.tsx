import React from 'react';
import {Bus, TrainFront, TramFront} from 'lucide-react';
import type {TransitVehicleKind} from '../../types/mobility';

interface VehicleIconProps {
  kind: TransitVehicleKind;
  className?: string;
}

export const VehicleIcon: React.FC<VehicleIconProps> = ({
  kind,
  className = 'h-4 w-4',
}) => {
  switch (kind) {
    case 'tram':
      return <TramFront className={className} />;
    case 'train':
    case 'metro':
      return <TrainFront className={className} />;
    default:
      return <Bus className={className} />;
  }
};
