import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('posh')

export default function Page() {
  return <ClusterHubPage hubKey="posh" />
}
