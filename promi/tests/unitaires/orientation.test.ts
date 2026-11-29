/**
 * D1 (C-333, Tom, 29 nov. 2026 : « faut bloquer le mode paysage quand on penche le device ») — portrait à l'endroit seulement, sur iPhone et
 * Android : Info.plist, le projet Xcode et AndroidManifest.xml. C-340 (Tom, 29 nov. 2026) : iPhone seul pour la version 1, l'iPad n'est plus déclaré. La sonde : `UIInterfaceOrientationLandscapeLeft` ajouté, chaque lecture rougit.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const R = join(import.meta.dirname, '..', '..');
const lire = (f: string): string => readFileSync(join(R, f), 'utf8');
const PORTRAIT = ['UIInterfaceOrientationPortrait'];

/** ce qu'Info.plist déclare : une liste d'orientations par clé (`~ipad` compris, s'il revenait) ; les clés d'iPhone absentes : iOS prend tout */
function plist(s: string): Record<string, string[]> {
  const r: Record<string, string[]> = {};
  for (const m of s.matchAll(
    /<key>(UISupportedInterfaceOrientations[^<]*|UIInterfaceOrientation[^<]*)<\/key>\s*(<array>[\s\S]*?<\/array>|<string>[^<]*<\/string>)/g,
  ))
    r[m[1]!] = [...m[2]!.matchAll(/<string>([^<]*)<\/string>/g)].map((x) => x[1]!);
  return r;
}
/** les orientations que le projet Xcode écrirait dans l'Info.plist (`INFOPLIST_KEY_UISupportedInterfaceOrientations…`) */
const xcode = (s: string): string[] =>
  [...s.matchAll(/INFOPLIST_KEY_UISupportedInterfaceOrientations\w*\s*=\s*"?([^";]*)"?;/g)].flatMap((m) =>
    m[1]!.split(/\s+/).filter((x) => x && x !== PORTRAIT[0]),
  );
/** ce qui déclare l'iPad : une famille d'appareils qui porte le 2 (ou aucune famille déclarée : Xcode prend celle du modèle), une clé `~ipad` */
const ipad = (projet: string, info: string): string[] => {
  const F = [...projet.matchAll(/TARGETED_DEVICE_FAMILY\s*=\s*"?([^";]*)"?;/g)].map((m) => m[1]!.trim());
  return [
    ...(F.length ? [] : ['aucune famille déclarée']),
    ...F.filter((f) => f !== '1').map((f) => `famille ${f}`),
    ...[...info.matchAll(/<key>([^<]*~ipad)<\/key>/g)].map((m) => m[1]!),
  ];
};
/** l'activité principale : sa valeur d'écran, et aucune autre qui tourne */
const android = (s: string): string[] =>
  [...s.matchAll(/<activity\b[^>]*>/g)].map((m) => /android:screenOrientation="([^"]*)"/.exec(m[0])?.[1] ?? 'aucune');

describe('portrait à l’endroit seulement (D1, C-333)', () => {
  it('Info.plist', () => {
    const p = plist(lire('ios/App/App/Info.plist'));
    expect(p['UISupportedInterfaceOrientations']).toEqual(PORTRAIT);
    for (const [k, v] of Object.entries(p)) expect(v, k).toEqual(PORTRAIT);
  });
  it('le projet Xcode n’écrit aucune autre orientation', () => {
    expect(xcode(lire('ios/App/App.xcodeproj/project.pbxproj'))).toEqual([]);
  });
  it('l’iPad n’est plus déclaré (C-340)', () => {
    const P = lire('ios/App/App.xcodeproj/project.pbxproj');
    const I = lire('ios/App/App/Info.plist');
    expect(ipad(P, I)).toEqual([]);
    // la sonde : l'iPad redéclaré rougit
    expect(ipad(P.replace('TARGETED_DEVICE_FAMILY = 1;', 'TARGETED_DEVICE_FAMILY = "1,2";'), I)).toEqual([
      'famille 1,2',
    ]);
    expect(
      ipad(
        P,
        I.replace(
          '<key>UIMainStoryboardFile</key>',
          '<key>UISupportedInterfaceOrientations~ipad</key><array/><key>UIMainStoryboardFile</key>',
        ),
      ),
    ).toEqual(['UISupportedInterfaceOrientations~ipad']);
  });
  it('AndroidManifest.xml', () => {
    const f = 'android/app/src/main/AndroidManifest.xml';
    if (!existsSync(join(R, 'android'))) return;
    const a = android(lire(f));
    expect(a.length).toBeGreaterThan(0);
    for (const o of a) expect(o).toBe('portrait');
  });
  it('la sonde : un paysage ajouté rougit, partout', () => {
    const i = lire('ios/App/App/Info.plist').replace(
      '<string>UIInterfaceOrientationPortrait</string>',
      '<string>UIInterfaceOrientationPortrait</string><string>UIInterfaceOrientationLandscapeLeft</string>',
    );
    expect(plist(i)['UISupportedInterfaceOrientations']).not.toEqual(PORTRAIT);
    expect(
      xcode(
        'INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone = "UIInterfaceOrientationPortrait UIInterfaceOrientationLandscapeLeft";',
      ),
    ).toEqual(['UIInterfaceOrientationLandscapeLeft']);
    expect(android('<activity android:name=".MainActivity" android:exported="true">')).toEqual(['aucune']);
  });
});
