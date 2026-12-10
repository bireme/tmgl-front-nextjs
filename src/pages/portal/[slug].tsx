import { useContext, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { Container, Text } from '@mantine/core';
import { GlobalContext } from '@/contexts/globalContext';
import { PageBuilder } from '@/features/page-builder';
import type { PortalPageProps } from '@/server/portalPage';

/** Header, main landmark and footer are supplied once by the global _app layout. */
export default function PortalPage({ title, language, components }: PortalPageProps) {
  const { setRegionName, setCountryName, globalConfig } = useContext(GlobalContext);
  useEffect(() => {
    // Also reset a regional/country context left by client-side navigation.
    setRegionName('');
    setCountryName('');
  }, [setRegionName, setCountryName]);

  const rssFilter = globalConfig?.acf.filter_rss || '';
  const context = useMemo(() => ({ language, rssFilter }), [language, rssFilter]);
  const pageTitle = `${title || 'Portal'} - The WHO Traditional Medicine Global Library`;
  return <>
    <Head>
      <title>{pageTitle}</title>
      <meta key="og:title" property="og:title" content={pageTitle} />
      <meta key="twitter:title" name="twitter:title" content={pageTitle} />
    </Head>
    {components.length ? <PageBuilder components={components} context={context} /> : <Container size="xl" py="xl"><Text>No content has been added to this page yet.</Text></Container>}
  </>;
}

export { portalPageProps as getServerSideProps } from '@/server/portalPage';
