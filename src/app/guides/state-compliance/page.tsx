import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('state-compliance')

export default function Page() {
  return <ClusterHubPage hubKey="state-compliance" />
}
