import {useEffect,useState,useSyncExternalStore} from 'react';
import {createTracker} from './tracker.js';

export function useTracker(onEmpty){
  const [t]=useState(createTracker);
  const s=useSyncExternalStore(t.subscribe,t.getState);
  useEffect(()=>t.init(onEmpty),[t]);
  return{t,...s};
}
