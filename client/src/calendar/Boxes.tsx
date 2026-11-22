import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function Boxes() {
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
                    Description of objectives.
                  </CardContent>
              </Card>
          </TabsContent>
          <TabsContent value="decisions">
            <Card>
                <CardHeader>
                    <CardTitle>Decisions</CardTitle>
                </CardHeader>
                <CardContent>
                    Description of decisions.
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="open-items">
            <Card>
                <CardHeader>
                    <CardTitle>Open Items</CardTitle>
                </CardHeader>
                <CardContent>
                    Description of open items.
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkpoints">
            <Card>
                <CardHeader>
                    <CardTitle>Checkpoints</CardTitle>
                </CardHeader>
                <CardContent>
                    Description of checkpoints.
                </CardContent>
            </Card>
          </TabsContent>
    </Tabs>
  )
}
