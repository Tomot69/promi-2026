/// <reference types="vite/client" />
declare module '*.js?raw' {
  const texte: string;
  export default texte;
}

/** la version construite (vite.config.ts) : le commit, « + » si `src` était modifié */
declare const __PROMI_VERSION__: string;

/** la construction « bac à sable » (`BAC=1`, vite.config.ts) : l'état sous `CLE_BAC`, aucun état embarqué */
declare const __PROMI_BAC__: boolean;
/** une construction faite pour importer l'état embarqué (`npm run ios:importer`) — jamais une construction ordinaire */
declare const __PROMI_IMPORTER__: boolean;
