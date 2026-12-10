import { DemoView, FrameworkSlug, ProspectSlug } from '../types/securebase';

export interface ResolvedRouteState {
  isComplianceRoute: boolean;
  initialView: DemoView;
  prospect: ProspectSlug;
  framework: FrameworkSlug;
}

const VALID_PROSPECTS: ReadonlySet<string> = new Set(['cnb', 'parkland', 'txdob', 'enterprise']);
const VALID_FRAMEWORKS: ReadonlySet<string> = new Set([
  'ffiec',
  'hipaa',
  'txdob',
  'soc2',
  'fedramp',
  'pci',
]);

export function resolvePathRouteState(
  pathname: string,
  search: string
): ResolvedRouteState {
  const normalizedPath = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  const rawProspect = params.get('prospect')?.trim().toLowerCase() ?? '';
  const rawFramework = params.get('framework')?.trim().toLowerCase() ?? '';

  if (normalizedPath === '/examiner' || normalizedPath.startsWith('/examiner/')) {
    return {
      isComplianceRoute: false,
      initialView: 'examiner',
      prospect: 'txdob',
      framework: 'txdob',
    };
  }

  if (normalizedPath === '/provenance' || normalizedPath.startsWith('/provenance/')) {
    return {
      isComplianceRoute: false,
      initialView: 'provenance',
      prospect: 'enterprise',
      framework: 'soc2',
    };
  }

  if (normalizedPath === '/tco' || normalizedPath.startsWith('/tco/')) {
    return {
      isComplianceRoute: false,
      initialView: 'tco',
      prospect: 'enterprise',
      framework: 'ffiec',
    };
  }

  const isComplianceRoute =
    normalizedPath === '/compliance' ||
    normalizedPath.startsWith('/compliance/') ||
    VALID_PROSPECTS.has(rawProspect) ||
    VALID_FRAMEWORKS.has(rawFramework);

  let prospect: ProspectSlug = 'enterprise';
  if (VALID_PROSPECTS.has(rawProspect)) {
    prospect = rawProspect as ProspectSlug;
  }

  let framework: FrameworkSlug =
    prospect === 'cnb'
      ? 'ffiec'
      : prospect === 'parkland'
        ? 'hipaa'
        : prospect === 'txdob'
          ? 'txdob'
          : 'ffiec';
  if (VALID_FRAMEWORKS.has(rawFramework)) {
    framework = rawFramework as FrameworkSlug;
  }

  return {
    isComplianceRoute,
    initialView: isComplianceRoute ? 'compliance' : 'overview',
    prospect,
    framework,
  };
}

export function buildComplianceUrl(prospect: ProspectSlug, framework: FrameworkSlug): string {
  const params = new URLSearchParams();
  params.set('prospect', prospect);
  params.set('framework', framework);
  return `/compliance?${params.toString()}`;
}
