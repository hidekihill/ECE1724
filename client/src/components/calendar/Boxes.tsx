import type { SharedItem } from "../../realtime/ProjectLive"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function Boxes({ items }: { items?: SharedItem[] }) {
  const content = (section: string) => items === undefined ? <p>Select a project with an available board.</p> : <ul>{items.filter((item) => item.section === section).map((item) => <li key={item.id}>{item.text}</li>)}</ul>;
  return (
    <Tabs defaultValue="objectives">
      <TabsList>
        <TabsTrigger value="objectives">Objectives</TabsTrigger>
        <TabsTrigger value="decisions">Decisions</TabsTrigger>
        <TabsTrigger value="open-items">Open Items</TabsTrigger>
        <TabsTrigger value="checkpoints">Checkpoints</TabsTrigger>
      </TabsList>
          <TabsContent value="objectives">
              <Card className="max-w-150 text-balance">
                  <CardHeader>
                      <CardTitle>Objectives</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {content("objective")}
                  </CardContent>
              </Card>
          </TabsContent>
          <TabsContent value="decisions">
            <Card>
                <CardHeader>
                    <CardTitle>Decisions</CardTitle>
                </CardHeader>
                <CardContent>
                    {content("decision")}
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="open-items">
            <Card>
                <CardHeader>
                    <CardTitle>Open Items</CardTitle>
                </CardHeader>
                <CardContent>
                    {content("open_item")}
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkpoints">
            <Card>
                <CardHeader>
                    <CardTitle>Checkpoints</CardTitle>
                </CardHeader>
                <CardContent>
                    {content("checkpoint")}
                </CardContent>
            </Card>
          </TabsContent>
    </Tabs>
  )
}
