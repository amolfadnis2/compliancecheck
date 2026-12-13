import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('gst')

export default function Page() {
  return <ClusterHubPage hubKey="gst" />
}
