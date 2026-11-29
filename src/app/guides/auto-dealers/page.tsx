import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('auto-dealers')

export default function Page() {
  return <ClusterHubPage hubKey="auto-dealers" />
}
