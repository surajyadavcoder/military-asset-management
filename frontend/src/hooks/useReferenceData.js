import { useEffect, useState } from 'react';
import api from '../api/client';

export function useReferenceData() {
  const [bases, setBases] = useState([]);
  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([api.get('/bases'), api.get('/equipment-types')])
      .then(([basesRes, equipRes]) => {
        if (!mounted) return;
        setBases(basesRes.data);
        setEquipmentTypes(equipRes.data);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  return { bases, equipmentTypes, loading };
}
